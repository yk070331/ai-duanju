"""Browser acceptance for the Qoder competition branch. Run against the competition homepage."""
import argparse
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check(homepage):
    with sync_playwright() as driver:
        browser = driver.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page(locale="zh-CN", accept_downloads=True)
        page.goto(homepage)
        # Five user actions, counted from an open homepage. Downloads are checked separately.
        page.get_by_test_id("continuity-example").click(timeout=5000)
        editor = page.get_by_test_id("continuity-script")
        report = page.get_by_test_id("continuity-result")
        expect(report).to_be_visible()
        expect(report).to_have_attribute("data-issue-count", "0")
        original = editor.input_value()
        scenes = re.split(r"\n\s*\n", original.strip())
        assert len(scenes) == 2 and "钥匙" in scenes[0] and "开门" in scenes[1]
        editor.fill("\n\n".join(reversed(scenes)))
        page.get_by_test_id("continuity-check").click()
        expect(report).to_have_attribute("data-issue-count", "1")
        for detail in ("乙", "钥匙", "开门", "场"):
            expect(report).to_contain_text(detail)
        conflict = report.inner_text()
        assert any(word in conflict for word in ("尚未", "未持有", "未取得", "未获得", "未收到"))
        editor.fill(original)
        page.get_by_test_id("continuity-check").click()
        expect(report).to_have_attribute("data-issue-count", "0")
        expect(report).not_to_have_text(conflict)
        with page.expect_download() as pending:
            page.get_by_test_id("continuity-export").click()
        download = pending.value
        assert not download.failure()
        exported = Path(download.path()).read_text(encoding="utf-8-sig")
        assert re.search(r"无问题|未发现|通过|0\s*(?:个|条|处)|\"(?:issues|findings)\"\s*:\s*\[\s*\]", exported)
        print("PASS: original=0, reversed=1, restored=0; five actions; restored report exported.")
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("homepage", help="URL of the running competition homepage")
    check(parser.parse_args().homepage)
