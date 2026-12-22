<script lang="ts">
    import { onMount } from "svelte";
    import { openPdf, renderPage } from "./pdf";
    export let src: string;
    export let english = false;
    let canvas: HTMLCanvasElement;
    let page = 1, pages = 0, zoom = 1;
    let failed = false, busy = false;
    let doc: Awaited<ReturnType<typeof openPdf>>;
    async function draw(n: number) {
        busy = true;
        try {
            await renderPage(doc, n, canvas, 1750);
            page = n;
        } catch { failed = true; }
        finally { busy = false; }
    }
    onMount(() => {
        let closed = false;
        openPdf(src).then(pdf => {
            if (closed) return pdf.loadingTask.destroy();
            doc = pdf;
            pages = pdf.numPages;
            return draw(1);
        }).catch(() => failed = true);
        return () => { closed = true; doc?.loadingTask.destroy(); };
    });
</script>
<div class="paper">
    <div class="paper-scroll">
        {#if failed}{english?"Cannot display this document.":"문서를 표시할 수 없습니다."}{:else if !pages}{english?"Loading…":"문서를 불러오는 중…"}{/if}
        <canvas bind:this={canvas} style:width={zoom*100+"%"} aria-label={english?"Page "+page:"문서 "+page+"쪽"}></canvas>
    </div>
    <div class="tools">
        <button disabled={busy || page <= 1} on:click={() => draw(page-1)} aria-label={english?"Previous page":"이전 쪽"}>‹</button>
        {page} / {pages}
        <button disabled={busy || page >= pages} on:click={() => draw(page+1)} aria-label={english?"Next page":"다음 쪽"}>›</button>
        <button aria-label={english?"Zoom out":"축소"} disabled={zoom<=1} on:click={() => zoom-=.5}>−</button>
        <button aria-label={english?"Zoom in":"확대"} disabled={zoom>=4} on:click={() => zoom+=.5}>＋</button>
        <a href={src} download="archive.pdf">PDF ↓</a>
    </div>
</div>
