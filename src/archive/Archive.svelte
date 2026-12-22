<script lang="ts">
    import { onMount, tick } from "svelte";
    import published from "./catalog.json";
    import { blank, slots, outfit, type Catalog, type Item, type Entry } from "./layout";
    import type { Candidate } from "./media";
    import Paper from "./Paper.svelte";
    import Viewer from "./Viewer.svelte";
    import Notes from "./Notes.svelte";
    import Browser from "./Studio.svelte";

    export let frame:number;
    export let editing:boolean;
    export let push:(back:()=>void)=>void;
    export let back:()=>void;

    const isFrame=frame>=0;
    const studio=import.meta.env.DEV && editing ? import("./studio") : null;
    const media=import.meta.env.DEV && editing ? import("./media") : null;
    const fetchPage=studio ? async (url:string)=>(await studio).request("page",{url}) : undefined;
    const english=document.documentElement.dataset.hallLanguage==="en";
    const generate=editing && localStorage.getItem("hall-generate")==="1";
    const labels=english?["Top","Bottom","Shoes","Accessory 1","Accessory 2","Accessory 3"]:slots;
    let data:Catalog=published;
    let record:Entry=data.frames[frame] || blank();
    let worn=outfit(data,0);
    let detail:Item|undefined;
    let selected=0;
    let look=0;
    let changed=false;
    let shopping=false;
    let editable=false;
    let loading=editing;
    let busy=false;
    let error="";
    let status="";
    let picker:HTMLInputElement;
    let close:HTMLButtonElement|null=null;
    let hovered=-1;
    let logOpen=false;
    let logs:string[]=[];
    let ratio=.707;
    let newLook="";
    let controls=false;
    let deleted=false;

    $: if(record.image) measure(record.image);
    $: returnName=detail ? (english?"Wardrobe":"옷장으로"):(english?"Entrance":"현관으로");
    function measure(src:string) {
        const image=new Image();
        image.onload=()=>{if(record.image===src) ratio=image.naturalWidth/image.naturalHeight;};
        image.src=src;
    }

    onMount(()=>{
        if(!studio) return;
        let disposed=false;
        studio.then(api=>api.request("load")).then((draft:Catalog)=>{
            if(disposed) return;
            data=draft;
            record=data.frames[frame] || blank();
            worn=outfit(data,0);
            loading=false;
            if(!isFrame) {
                refreshPrices();
                recoverLegacyOutfit(()=>disposed);
            }
        }).catch(reason=>error=reason.message);
        return ()=>{disposed=true;};
    });

    async function perform(message:string, work:()=>Promise<void>) {
        if(busy) return;
        busy=true;
        status=message;
        try {
            await work();
            if(status===message) status="";
        } catch(reason) {
            status=reason instanceof Error?reason.message:String(reason);
        } finally {busy=false;}
    }

    async function refreshPrices() {
        if(!studio) return;
        try {
            const {observations}=await (await studio).request("collect");
            for(const {id,price} of observations) {
                const item=data.items.find(i=>i.id===id);
                if(!item) continue;
                item.prices=item.prices.filter(p=>p.date!==price.date || (p.currency||"KRW")!==price.currency);
                item.prices.push(price);
            }
            data={...data};
            if(detail) detail=data.items.find(i=>i.id===detail?.id);
        } catch { /* Offline browsing still uses the most recent observations. */ }
    }

    async function recoverLegacyOutfit(disposed:()=>boolean) {
        if(!media) return;
        for(const [index,item] of worn.entries()) {
            if(disposed()) return;
            if(!item?.source || item.kind) continue;
            try {
                const recovered=await (await media).garment(item.source,index,generate);
                if(disposed() || worn[index]?.id!==item.id) continue;
                Object.assign(item,{kind:recovered.kind,image:recovered.image,depth:recovered.depth});
                worn=[...worn];
                if(detail?.id===item.id) detail=item;
            } catch {
                // A removed product must not destroy the owner's saved copy.
            }
        }
    }

    function inside() {
        push(()=>{
            detail=undefined;
            shopping=false;
            status="";
            tick().then(()=>close?.focus());
        });
    }

    function selectSlot(i:number) {
        selected=i;
        const item=worn[i];
        if(shopping && !item) return;
        if(!shopping) inside();
        shopping=!item;
        detail=item;
        controls=false;
    }

    function wear(item:Item|undefined,i=selected) {
        if(item) worn=worn.map(old=>old?.id===item.id?undefined:old);
        worn[i]=item;
        selected=i;
        changed=true;
    }

    function switchLook(i:number) {
        look=i;
        worn=outfit(data,i);
        changed=false;
    }

    function rememberLook() {
        const ids=worn.map(item=>item?.id || "");
        const active=data.looks[look];
        if(newLook.trim() || (!active && changed)) {
            data.looks=[{ids,name:newLook.trim() || (english?"My outfit":"현재 코디"),visible:false},...data.looks];
            look=0;
        } else if(changed && active) active.ids=ids;
        changed=false;
        newLook="";
    }

    async function save(publish=false) {
        if(!studio) return;
        if(publish && !confirm(english?"Export public records and original PDFs?":"공개 대상과 원본 PDF를 사이트에 내보낼까요?")) return;
        await perform(english?"Saving…":"저장 중…",async()=>{
            if(isFrame) {
                if(deleted) delete data.frames[frame];
                else data.frames[frame]=record;
            } else rememberLook();
            await (await studio).request(publish?"publish":"save",{frame,data});
            document.dispatchEvent(new CustomEvent("hall:saved",{detail:data}));
            editable=false;
            controls=false;
            logOpen=false;
            status=publish?(english?"Exported":"공개본을 만들었어요."):"";
        });
    }

    function historyLog(id?:string,remove=false) {
        if(!studio) return;
        perform("",async()=>{
            const result=await (await studio).request("history",{frame,id,remove});
            if(id && !remove) {
                if(isFrame) {
                    record=result.value || blank();
                    deleted=!result.value;
                } else {
                    data={...data,...result.value};
                    switchLook(0);
                    if(shopping || detail) back();
                }
                editable=true;
                logOpen=false;
            } else {
                logs=result;
                logOpen=true;
            }
        });
    }

    function add(input:Candidate|string|File,i:number) {
        if(!media) return;
        editable=true;
        perform(english?"Processing…":"처리 중…",async()=>{
            const helpers=await media;
            if(isFrame && input instanceof File) {
                const photo=await helpers.readFrame(input);
                record={...record,...photo,analysis:""};
                deleted=false;
                if(generate) {
                    status=english?"Analyzing…":"사진을 분석하는 중…";
                    await helpers.describePhoto(record);
                    record={...record};
                    status="";
                }
                return;
            }
            const result=await helpers.garment(input,i,generate);
            const previous=data.items.find(item=>item.source && item.source===result.source && item.slot===result.slot);
            if(previous) {
                previous.image=result.image;
                previous.kind=result.kind;
                previous.depth=result.depth;
                if(result.analysis) previous.analysis=result.analysis;
            } else data.items=[result,...data.items];
            wear(previous || result,i);
            if(shopping) back();
        });
    }

    function drop(event:DragEvent,i:number) {
        hovered=-1;
        const transfer=event.dataTransfer;
        if(!transfer || !editing || busy) return;
        const url=(transfer.getData("text/uri-list") || transfer.getData("text/plain")).split("\n").find(line=>line.startsWith("https://"));
        if(!isFrame && url) {
            const markup=transfer.getData("text/html");
            const image=markup.match(/<img[^>]+\bsrc=["'](https:\/\/[^"']+)["']/i)?.[1];
            const link=markup.match(/<a[^>]+\bhref=["'](https:\/\/[^"']+)["']/i)?.[1];
            const source=(link || url).trim().replaceAll("&amp;","&");
            add(image?{url:source,image:image.replaceAll("&amp;","&"),title:""}:source,i);
        } else if(transfer.files[0]) add(transfer.files[0],i);
    }

    function removeItem(item:Item) {
        data.items=data.items.filter(piece=>piece.id!==item.id);
        data.looks=data.looks.map(set=>({...set,ids:set.ids.map(id=>id===item.id?"":id)}));
        worn=worn.map(piece=>piece?.id===item.id?undefined:piece);
    }
</script>

<div class="folio" class:document-view={isFrame} class:wardrobe={!isFrame && !detail} class:editing={editable}
    lang={english?"en":"ko"} style:--ratio={ratio}>
    <header>
        <span>{isFrame ? (english?"Frame":"액자")+" "+(frame+1) : detail ? labels[detail.slot] : (english?"Wardrobe":"옷장")}</span>
        {#if editing && !error && !loading}
            <button class="icon" disabled={busy} aria-label={english?"History":"수정 기록"} title={english?"History":"수정 기록"} on:click={()=>historyLog()}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5v6h6M3 11a9 9 0 1 1 2 7M12 7v5l4 2"/></svg>
            </button>
            <button class="lock" class:unlocked={editable} disabled={busy} aria-pressed={editable}
                title={editable?(english?"Lock and save":"잠그고 저장"):(english?"Edit":"편집")}
                aria-label={editable?(english?"Lock and save":"잠그고 저장"):(english?"Edit":"편집")}
                on:click={()=>editable?save():editable=true}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16-1 5 5-1L21 7l-4-4zm10-10 4 4"/></svg>
            </button>
        {/if}
    </header>
    {#if loading || error}
        <div><p role="status">{error || "…"}</p><button on:click={back}>×</button></div>
    {:else}
        <div class="spread">
            {#if isFrame}
                <section class="mount">
                    <div class="gilt">
                        {#if editable}
                            <span class="frame-inflow" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                            <input hidden type="file" bind:this={picker} accept="image/*,application/pdf" on:cancel|stopPropagation
                                on:change={event=>{const file=event.currentTarget.files?.[0];if(file) add(file,frame);}}/>
                            <button class="frame-picker" class:chosen={hovered===frame} disabled={busy}
                                aria-label={english?"Choose photo or PDF":"사진 또는 PDF 선택"}
                                on:click={()=>{picker.value="";picker.click();}}
                                on:dragover|preventDefault={()=>hovered=frame} on:dragleave={()=>hovered=-1}
                                on:drop|preventDefault={event=>drop(event,frame)}>
                                {#if record.image}<img class="print" src={record.image} alt={record.title}/>{/if}
                            </button>
                        {:else if record.pdf}
                            {#key record.pdf}<Paper src={record.pdf} {english}/>{/key}
                        {:else if record.image}
                            <img class="print" src={record.image} alt={record.title}/>
                        {:else}<div class="empty-frame"></div>{/if}
                    </div>
                </section>
            {:else if detail}
                {#key detail.image}<Viewer item={detail} {english}/>{/key}
            {:else}
                <section class="fitting">
                    <div class="case">
                        {#each labels as name,i}
                            {@const item=worn[i]}
                            <button class:chosen={shopping && i===selected} class:receiving={hovered===i} disabled={busy}
                                aria-label={name+" · "+(item?.title || (english?"Empty":"비어 있음"))}
                                on:click={()=>selectSlot(i)} on:dragover|preventDefault={()=>hovered=i}
                                on:dragleave={()=>hovered=-1} on:drop|preventDefault={event=>drop(event,i)}>
                                {#if item}<img src={item.image} alt={item.title}/>{:else}<span>{name}</span>{/if}
                            </button>
                        {/each}
                    </div>
                    <div class="tools looks">
                        {#each data.looks as set,i}
                            <button class:chosen={look===i && !changed} on:click={()=>switchLook(i)}>{set.name}</button>
                        {/each}
                        {#if editing || data.items.length}
                            <button on:click={()=>controls=!controls} aria-label={english?"Collection":"보관함"}>☷</button>
                        {/if}
                    </div>
                    {#if controls}
                        <div class="collection">
                            <button on:click={()=>controls=false}>×</button>
                            {#each data.items as item}
                                <div class="piece">
                                    <button on:click={()=>{wear(item,item.slot===3 && selected>=3?selected:item.slot); controls=false;}}>
                                        <img src={item.image} alt=""/>{item.title}
                                    </button>
                                    {#if editable}<button on:click={()=>removeItem(item)}>{english?"Delete":"삭제"}</button>{/if}
                                </div>
                            {/each}
                            {#if editable}
                                <input aria-label={english?"Outfit name":"코디 이름"} placeholder={english?"New outfit name":"새 코디 이름"} bind:value={newLook}/>
                                <button disabled={!newLook.trim()} on:click={rememberLook}>＋</button>
                                {#each data.looks as set,i}
                                    <button on:click={()=>{data.looks=data.looks.filter((_,n)=>i!==n);switchLook(0);}}>{set.name} ×</button>
                                {/each}
                            {/if}
                        </div>
                    {/if}
                </section>
            {/if}
            <aside class="details">
                {#if isFrame}
                    <section class="notes"><Notes bind:entry={record} {english} {editable}/></section>
                {:else if detail}
                    <section class="notes">
                        <Notes bind:entry={detail} item={detail} {english} {editable}/>
                        {#if editable}<button on:click={()=>{wear(undefined);back();}}>{english?"Take off":"빼기"}</button>{/if}
                    </section>
                {:else if shopping}
                    {#key selected}
                        <Browser {english} {selected} {fetchPage} {add} finish={back}/>
                    {/key}
                {:else}
                    {#key worn.map(item=>item?.id+"-"+item?.kind).join(":")}
                        <Viewer {worn} {english}/>
                    {/key}
                {/if}
                {#if status}<p class="feedback" role="status">{status}</p>{/if}
                <button class="return" aria-label={returnName} bind:this={close} on:click={()=>shopping?history.go(-2):back()}>
                    {#if !detail}
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3l9 8v10h-6v-7H9v7H3z"/></svg>
                    {:else}×{/if}
                </button>
            </aside>
        </div>
    {/if}
    {#if logOpen}
        <div class="history-shade">
            <div class="revision-log" role="dialog" aria-label={english?"History":"수정 기록"}>
                <header><span>{english?"History":"수정 기록"}</span><button on:click={()=>logOpen=false}>×</button></header>
                {#each logs as id}
                    <div class="tools">
                        <time>{new Date(Number(id.split("-")[0])).toLocaleString(english?"en-US":"ko-KR")}</time>
                        <button on:click={()=>historyLog(id)}>{english?"Load":"불러오기"}</button>
                        <button on:click={()=>historyLog(id,true)}>{english?"Delete":"삭제"}</button>
                    </div>
                {:else}<p>{english?"No earlier versions.":"이전 기록이 없어요."}</p>{/each}
                {#if isFrame}<button on:click={()=>{record=blank();deleted=true;editable=true;logOpen=false;}}>{english?"Clear frame":"액자 비우기"}</button>{/if}
                <details>
                    <summary>{english?"Exhibit settings":"전시 설정"}</summary>
                    {#each isFrame?[record]:data.items as entry}
                        <label><input type="checkbox" bind:checked={entry.visible}/> {entry.title || (english?"Frame":"액자")}</label>
                        <label><input type="checkbox" bind:checked={entry.showMemo}/> {english?"Include note":"메모도 공개"}</label>
                    {/each}
                    {#if !isFrame}
                        {#each data.looks as set}<label><input type="checkbox" bind:checked={set.visible}/> {set.name}</label>{/each}
                    {/if}
                    <button disabled={busy} on:click={()=>save(true)}>{english?"Export exhibit":"공개본 만들기"}</button>
                </details>
            </div>
        </div>
    {/if}
</div>
