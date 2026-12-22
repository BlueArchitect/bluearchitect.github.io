<script lang="ts">
    import type { Candidate } from "./media";
    import { connectShop } from "./shopDrag";

    export let english:boolean;
    export let selected:number;
    export let add:(entry:Candidate,slot:number)=>void;
    export let finish:()=>void;
    export let fetchPage:((url:string)=>Promise<string>)|undefined;

    const shops=[
        {name:"페플",host:"www.fairplay142.com"},
        {name:"언더70",host:"www.under70.kr"},
        {name:"더액션",host:"www.theaction.co.kr"},
        {name:"Olive",host:"www.oliveclothing.com"},
    ];
    let shop=english?3:selected>=2?2:0;
    const terms=[["셔츠","팬츠","스니커즈","가방"],["shirt","pants","shoes","bag"]];
    const initialTerm=(index:number)=>terms[index===3?1:0][Math.min(selected,3)];
    let query=initialTerm(shop);
    let address="";
    let html="";
    let pending=false;
    let error="";
    let version=0;
    const stack:string[]=[];

    function search(){
        const olive=shop===3;
        const url=new URL(olive?"/search.php":"/product/search.html","https://"+shops[shop].host);
        url.searchParams.set(olive?"search_query":"keyword",query.trim() || initialTerm(shop));
        navigate(url.href);
    }
    function switchShop(event:Event) {
        const next=Number((event.target as HTMLSelectElement).value);
        if(query===initialTerm(shop) || (next===3)!==(shop===3)) query=initialTerm(next);
        shop=next;
        stack.length=0;
        address="";
        search();
    }
    async function navigate(url:string,remember=true) {
        if(address && remember) stack.push(address);
        const token=++version;
        address=url;
        html="";
        error="";
        if(!fetchPage) return;
        pending=true;
        try {
            const markup=await fetchPage(url);
            if(token===version) html=markup;
        } catch {
            if(token===version) error=english?"Page unavailable. Try another store.":"페이지를 열 수 없어요. 다른 상점을 선택하세요.";
        } finally {
            if(token===version) pending=false;
        }
    }
    function wire(frame:HTMLIFrameElement) {
        return connectShop(frame,address,(product,slot=selected)=>add(product,slot),navigate);
    }
    search();
</script>
<div class="shop-browser">
    <form class="shop-nav" on:submit|preventDefault={search}>
        <button type="button" on:click={()=>stack.length?navigate(stack.pop()!,false):finish()} aria-label={english?"Back":"뒤로"}>←</button>
        <select aria-label={english?"Store":"상점"} value={shop} on:change={switchShop}>
            {#each shops as merchant,i}<option value={i}>{merchant.name}</option>{/each}
        </select>
        <input type="search" aria-label={english?"Search the store":"상점 검색"} bind:value={query}/>
        <button type="submit">{english?"Search":"검색"}</button>
        <a href={address} target="_blank" rel="noreferrer" aria-label={english?"Open store":"원문 열기"}>↗</a>
        <button type="button" on:click={finish} aria-label={english?"Try on":"착용 보기"}>×</button>
    </form>
    <div class="site-window">
        {#key version}
            {#if !fetchPage}
                <iframe title={english?"Shopping website":"쇼핑 웹페이지"} src={address}
                    sandbox="allow-scripts allow-same-origin allow-forms" referrerpolicy="no-referrer"></iframe>
            {:else if html}
                <iframe title={english?"Store page":"쇼핑 웹페이지"} srcdoc={html} sandbox="allow-same-origin"
                    use:wire referrerpolicy="no-referrer"></iframe>
            {/if}
        {/key}
        {#if pending}<span role="status">{english?"Opening store…":"상점을 여는 중…"}</span>{/if}
        {#if error}<span role="alert">{error}</span>{/if}
    </div>
    {#if !fetchPage && import.meta.env.DEV}
        <small>{english?"Read-only · Use the Hall Studio link to place clothes.":"열람 전용 · 옷을 배치하려면 터미널의 Hall Studio 전용 주소로 접속하세요."}</small>
    {/if}
</div>
