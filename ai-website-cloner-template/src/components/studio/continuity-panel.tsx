"use client";

import { useRef, useState, type RefObject } from "react";
import { checkContinuity, ruleset as engineRuleset, version as engineVersion, type ContinuityFinding } from "@/lib/studio/continuity-engine.cjs";
import { useUI } from "@/lib/i18n/provider";
import styles from "./continuity-panel.module.css";
import { revealManuscriptPosition } from "./reveal-manuscript-position";

function swappedSampleText(scenes: string[], pair: number[]) {
  const next = [...scenes];
  const [first, second] = pair;
  [next[first], next[second]] = [next[second], next[first]];
  return next.join("\n\n");
}

const samples = [
  { label: "钥匙交接", pair: [0, 1], scenes: [
    "第1场 走廊\n甲把钥匙交给乙。", "第2场 门前\n乙用钥匙开门。",
  ] },
  { label: "同一道具多次交接", pair: [2, 3], scenes: [
    "第1场 值班室\n甲把钥匙交给乙。", "第2场 候场室\n乙用钥匙开门。",
    "第3场 过道\n乙把钥匙交给丙。", "第4场 舞台侧门\n丙用钥匙开门。",
    "第5场 值班室\n丙把钥匙交给甲。",
  ] },
  { label: "两件道具独立流转", pair: [1, 3], scenes: [
    "第1场 道具室\n甲把钥匙交给乙。", "第2场 后台\n丙把手电筒交给丁。",
    "第3场 门口\n乙用钥匙开门。", "第4场 观众席\n丁用手电筒照明。",
    "第5场 道具室\n乙把钥匙交给甲。",
  ] },
];

function normalizeBreaks(text: string) {
  return text.replace(/\r\n?/g, "\n");
}

function originalOffset(text: string, normalizedOffset: number) {
  let offset = 0;
  for (let index = 0; index < normalizedOffset; index++) {
    offset += text[offset] === "\r" && text[offset + 1] === "\n" ? 2 : 1;
  }
  return offset;
}

type Report = {
  text: string;
  sourceKey: string;
  source: string;
  checkedAt: string;
  version: number;
  findings: ContinuityFinding[];
  added: ContinuityFinding[];
  resolved: ContinuityFinding[];
};

function identify(issue: ContinuityFinding) {
  return JSON.stringify([issue.item, issue.user, issue.sceneHeading, issue.sentence,
    issue.requiredSceneHeading, issue.requiredSentence]);
}

function difference(current: ContinuityFinding[], previous: ContinuityFinding[]) {
  const counts = new Map<string, number>();
  for (const issue of previous) counts.set(identify(issue), (counts.get(identify(issue)) ?? 0) + 1);
  return current.filter(issue => {
    const key = identify(issue);
    const count = counts.get(key) ?? 0;
    if (count) counts.set(key, count - 1);
    return !count;
  });
}

function review(text: string, sourceKey: string, source: string, last: Report | null) {
  if (last?.text === text && last.sourceKey === sourceKey) return last;
  const findings = checkContinuity(text);
  const earlier = last?.findings ?? [];
  return { text, sourceKey, source, checkedAt: new Date().toISOString(),
    version: (last?.version ?? 0) + 1, findings,
    added: difference(findings, earlier), resolved: difference(earlier, findings) };
}

export default function ContinuityPanel({ text = "", demo = false, chapterNumber, sourceRef }: {
  text?: string; demo?: boolean; chapterNumber?: number; sourceRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  const ui = useUI();
  const sampleRef = useRef<HTMLTextAreaElement>(null);
  const [locateMessage, setLocateMessage] = useState("");
  const [sampleIndex, setSampleIndex] = useState(demo ? 0 : -1);
  const [sampleText, setSampleText] = useState(samples[0].scenes.join("\n\n"));
  const [report, setReport] = useState<Report | null>(() => demo
    ? review(samples[0].scenes.join("\n\n"), "sample:0", ui(`样例 · ${samples[0].label}`), null) : null);
  const current = sampleIndex < 0 ? text : sampleText;
  const stale = report?.text !== current;
  const sample = samples[sampleIndex];
  const sourceKey = sample ? `sample:${sampleIndex}` : `current:${chapterNumber ?? ""}`;
  const source = sample
    ? ui(`样例 · ${sample.label}`)
    : chapterNumber ? ui(`当前集 · 第${chapterNumber}集`) : ui("当前集正文");
  const originalText = sample ? sample.scenes.join("\n\n") : "";
  const swappedText = sample ? swappedSampleText(sample.scenes, sample.pair) : "";
  const showingSwapped = Boolean(sample) && sampleText === swappedText && sampleText !== originalText;
  const swapEnabled = Boolean(sample) && (sampleText === originalText || sampleText === swappedText);

  function choose(value: number) {
    setSampleIndex(value);
    setReport(null);
    setLocateMessage("");
    if (value >= 0) setSampleText(samples[value].scenes.join("\n\n"));
  }

  function swap() {
    if (!sample || !swapEnabled) return;
    setSampleText(showingSwapped ? originalText : swappedText);
  }

  function locate(line: number | undefined, sentence: string | undefined) {
    if (!report || stale) {
      setLocateMessage(ui("无法定位：正文已变化，请重新检查。"));
      return;
    }
    const target = sampleIndex >= 0 ? sampleRef.current : sourceRef?.current;
    if (!target) {
      setLocateMessage(ui("无法定位：未找到当前检查的正文输入框。"));
      return;
    }
    if (target.disabled) {
      setLocateMessage(ui("无法定位：正文输入框当前不可用。"));
      return;
    }
    const value = target.value;
    if (normalizeBreaks(value) !== normalizeBreaks(report.text)) {
      setLocateMessage(ui("无法定位：正文已变化，请重新检查。"));
      return;
    }
    if (typeof line !== "number" || !Number.isInteger(line) || line < 1) {
      setLocateMessage(ui("无法定位：缺少有效的行号信息。"));
      return;
    }
    if (typeof sentence !== "string" || !sentence.trim()) {
      setLocateMessage(ui("无法定位：缺少原句信息。"));
      return;
    }
    const needle = sentence.trim();
    const lines = normalizeBreaks(value).split("\n");
    if (line > lines.length) {
      setLocateMessage(ui(`无法定位：正文第 ${line} 行不存在。`));
      return;
    }
    const lineText = lines[line - 1];
    const start = lineText.indexOf(needle);
    if (start < 0) {
      setLocateMessage(ui(`无法定位：正文第 ${line} 行未找到该原句，请手动查找。`));
      return;
    }
    if (lineText.indexOf(needle, start + 1) >= 0) {
      setLocateMessage(ui(`无法定位：正文第 ${line} 行出现多次相同原句，请手动查找。`));
      return;
    }
    const absoluteStart = lines.slice(0, line - 1).reduce((total, row) => total + row.length + 1, 0) + start;
    setLocateMessage("");
    target.focus({ preventScroll: true });
    target.setSelectionRange(originalOffset(value, absoluteStart), originalOffset(value, absoluteStart + needle.length));
    target.scrollIntoView?.({ block: "center" });
    revealManuscriptPosition(target, originalOffset(value, absoluteStart));
  }

  function download() {
    if (stale || !report) return;
    const summary = report.findings.flatMap(item => {
      const lines = [item.message,
        ui("正文出现顺序") + "：" + ui("正文第") + " " + (item.sceneIndex + 1) + " " + ui("场") + " · " + item.sceneHeading];
      if (typeof item.requiredSceneIndex === "number") {
        lines.push(ui("交接所在场次") + "：" + ui("正文第") + " " + (item.requiredSceneIndex + 1) + " " + ui("场")
          + (item.requiredSceneHeading ? " · " + item.requiredSceneHeading : ""));
        if (item.requiredSentence) lines.push(ui("对应原句") + "：" + item.requiredSentence);
      }
      return lines;
    });
    const content = [
      ui("连续性审稿"),
      ui("检查时间：") + report.checkedAt,
      ui("检查引擎：") + engineVersion,
      ui("规则集：") + engineRuleset,
      ui("检查来源：") + report.source,
      ui("检查范围：") + ui("本次正文内受支持的道具交接与使用"),
      ui("检查序号") + " " + report.version,
      ui("当前问题") + " " + report.findings.length, ...summary,
      "", ui("受检正文"), report.text,
    ].join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", content], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "continuity-review.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className={styles.panel} data-testid="continuity-panel" aria-label={ui("连续性审稿")}>
    <h2>{ui("连续性审稿")}</h2>
    <div className={styles.controls}>
      <select aria-label={ui("检查来源")} data-testid="continuity-sample"
        value={sampleIndex} onChange={event => choose(Number(event.target.value))}>
        {!demo && <option value={-1}>{ui("当前集正文")}</option>}
        {samples.map(({label}, index) => <option key={label} value={index}>{ui(label)}</option>)}
      </select>
      {sample && <button type="button" data-testid="continuity-swap" onClick={swap} disabled={!swapEnabled}>{ui(showingSwapped ? "恢复原顺序" : sample.scenes.length === 2 ? "调换两场" : "调换示例场序")}</button>}
      {sample && !swapEnabled && <small>{ui("正文已修改，调换已停用；切换其他样例再选回可恢复。")}</small>}
      <button type="button" data-testid="continuity-check" className={styles.primary}
        disabled={!current.trim()} onClick={() => { setLocateMessage(""); setReport(review(current, sourceKey, source, report)); }}>{ui("检查")}</button>
      <button type="button" data-testid="continuity-export" disabled={!report || stale} onClick={download}>{ui("导出报告")}</button>
    </div>
    {sample && <textarea ref={sampleRef} aria-label={ui("样例正文")} data-testid="continuity-text" value={sampleText}
      onChange={event => setSampleText(event.target.value)} maxLength={150000} />}
    <div data-testid="continuity-result" data-issue-count={report?.findings.length ?? 0}
      data-stale={stale} aria-live="polite" className={styles.result}>
      {report ? <>
        <p>{ui("检查序号")} {report.version} · {ui("检查来源：")}{report.source} · {stale ? ui("正文已变化，待复核") : ui("当前问题") + " " + report.findings.length}</p>
        {!stale && <>
          <p>{ui("新增")} {report.added.length} · {ui("已解决")} {report.resolved.length}</p>
          {locateMessage && <p role="status" data-testid="continuity-locate-feedback" className={styles.locateFeedback}>{locateMessage}</p>}
          {report.findings.length ? <ul>{report.findings.map((item, index) => <li key={index}>
            <strong>{item.reason}</strong>
            <p>{ui("正文第")} {item.sceneIndex + 1} {ui("场")} · {item.sceneHeading}</p>
            <blockquote>{item.sentence}</blockquote>
            <button type="button" className={styles.locate} data-testid="continuity-locate-use"
              onClick={() => locate(item.line, item.sentence)}>{ui("定位原句")}</button>
            {item.requiredSentence && <><p>{ui("交接所在场次")} · {typeof item.requiredSceneIndex === "number" && <>{ui("正文第")} {item.requiredSceneIndex + 1} {ui("场")} · </>}{item.requiredSceneHeading}</p>
              <blockquote>{item.requiredSentence}</blockquote>
              <button type="button" className={styles.locate} data-testid="continuity-locate-handoff"
                onClick={() => locate(item.requiredLine, item.requiredSentence)}>{ui("定位交接原句")}</button></>}
          </li>)}</ul> : <p>{ui("未发现道具连续性问题。")}</p>}
          {report.resolved.length > 0 && <ul>{report.resolved.map((item, index) => <li key={index}>
            <strong>{ui("已解决")}</strong> · {item.sceneHeading} · {item.sentence}
          </li>)}</ul>}
        </>}
      </> : <p>{current.trim() ? ui("检查当前正文以生成报告。") : ui("正文为空，请先填写或选择样例。")}</p>}
    </div>
  </section>;
}
