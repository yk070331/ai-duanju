"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ContinuityPanel from "@/components/studio/continuity-panel";
import { Header } from "@/components/sites/storyplay/shared";
import { useUI } from "@/lib/i18n/provider";

export default function ContinuityDemoPage() {
  const ui = useUI();
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#241c33_0%,#0a0a0d_45%,#050506_100%)] text-neutral-100">
      <Header workspace />
      <main className="mx-auto w-full max-w-5xl px-5 pb-20 pt-28 sm:px-8">
        <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">{ui("体验连续性审稿")}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">
              {ui("粘贴或编辑短剧正文，检查道具是否在交接前就被使用。演示内容保留在当前页面。")}
            </p>
          </div>
          <Link href="/" className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm text-neutral-200 transition hover:border-white/35 hover:text-white">
            <ArrowLeft size={16} /> {ui("返回首页")}
          </Link>
        </div>
        <section aria-label={ui("连续性审稿演示")} className="rounded-3xl border border-white/10 bg-black/30 p-4 shadow-[0_30px_80px_rgba(0,0,0,0.45)] sm:p-6">
          <ContinuityPanel demo />
        </section>
      </main>
    </div>
  );
}