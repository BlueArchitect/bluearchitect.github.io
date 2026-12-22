<script lang="ts">
    import type { Entry, Item } from "./layout";
    export let entry:Entry;
    export let item:Item|undefined=undefined;
    export let english:boolean;
    export let editable=false;
    $: prices=item?.prices.slice().sort((a,b)=>a.date.localeCompare(b.date)) ?? [];
    $: currencies=[...new Set(prices.map(p=>p.currency || "KRW"))];
    $: memo=item ? (english?"Why I like it":"좋아하는 이유") : (english?"Note":"메모");
    $: dateLabel=english?"Date":"만든 날";
    $: dateSources=english?{exif:"Camera metadata",modified:"File modified · estimate",filename:"File name · estimate",printed:"Visible date · OCR",manual:"Manual"}:
        {exif:"촬영 정보",modified:"수정일 추정",filename:"파일명 추정",printed:"사진 속 날짜 · OCR",manual:"직접 지정"};

    function chart(series:Item["prices"]){
        const values=series.map(p=>p.price);
        const low=Math.min(...values);
        const high=Math.max(...values);
        const times=series.map(p=>Date.parse(p.date));
        const first=times[0];
        const duration=times[times.length-1]-first;
        return series.map(({price},i)=>[
            duration ? 5+290*(times[i]-first)/duration : 150,
            high===low ? 50 : 90-80*(price-low)/(high-low)
        ]);
    }
</script>
{#if editable && !item}
    <h2 contenteditable="plaintext-only" bind:textContent={entry.title} aria-label={english?"Title":"제목"}></h2>
    <time><input type="date" class="inline-date" aria-label={dateLabel} bind:value={entry.date}
        title={entry.dateSource?dateSources[entry.dateSource]:dateLabel} on:input={()=>entry.dateSource="manual"}/></time>
{:else}
    {#if entry.title}<h2>{entry.title}</h2>{/if}
    {#if entry.date}<time>{item?(english?"Released":"출시일"):dateLabel}　{entry.date}</time>{/if}
{/if}
{#if item?.source?.startsWith("https://")}<a href={item.source} target="_blank" rel="noreferrer">{english?"Source":"제품 원문"} ↗</a>{/if}
<h3>{memo}</h3>
{#if editable}
    <p class="inline-memo" contenteditable="plaintext-only" aria-label={memo} bind:textContent={entry.memo}></p>
{:else}
    <p>{entry.memo || (english?"No note yet.":"기록된 메모가 없어요.")}</p>
{/if}
{#if entry.analysis?.trim()}
    <h3>{english?"Agent analysis":"에이전트 분석"}</h3>
    <p>{entry.analysis}</p>
{/if}
{#if item && prices.length}
    <h3>{english?"Observed prices":"가격 기록"}</h3>
    {#each currencies as currency}
        {@const series=prices.filter(p=>(p.currency || "KRW")===currency)}
        {@const points=chart(series)}
        {#if points.length>1}
            <svg viewBox="0 0 300 100" role="img" aria-label={currency}>
                <polyline points={points.map(p=>p.join(",")).join(" ")} stroke="currentColor" stroke-width="2" fill="none"/>
                {#each points as [x,y]}<circle cx={x} cy={y} r="3" fill="currentColor"/>{/each}
            </svg>
        {/if}
        {#each series as p}<p>{p.date}　{p.price.toLocaleString(english?"en-US":"ko-KR",{style:"currency",currency})}</p>{/each}
    {/each}
{/if}
{#if item?.reviews.some(r=>r.url.startsWith("https://"))}
    <h3>{english?"Reviews":"블로그 후기"}</h3>
    {#each item.reviews.filter(r=>r.url.startsWith("https://")) as review}
        <a href={review.url} target="_blank" rel="noreferrer">{review.title} ↗</a>
    {/each}
{/if}
