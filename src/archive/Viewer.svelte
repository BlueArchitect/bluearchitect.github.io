<script lang="ts">
    import { onMount } from "svelte";
    import type { Item } from "./layout";
    import type { showModel } from "./garment";
    export let item:Item|undefined=undefined;
    export let worn:(Item|undefined)[]=[];
    export let english=false;
    let target:HTMLDivElement;
    let model:Awaited<ReturnType<typeof showModel>>;
    let failed=false;
    let photo=false;
    onMount(()=>{
        let closed=false;
        import("./garment").then(async viewer=>{
            if(closed) return;
            const result=await viewer.showModel(target,item?[item]:worn,!item);
            if(closed) result?.dispose();
            else model=result;
        }).catch(()=>failed=true);
        return ()=>{closed=true;model?.dispose();};
    });
</script>
<div class="model" class:character={!item}>
    <div class="orbit" bind:this={target} hidden={photo} aria-label={english?"Rotate":"회전"}></div>
    {#if item && (failed || photo)}<img src={item.image} alt={item.title}/>{/if}
    <div class="tools">
        {#if failed}{english?"3D unavailable":"3D를 표시할 수 없어요."}
        {:else if model}
            {#if item}<button on:click={()=>photo=!photo}>{photo?"3D":(english?"Photo":"사진")}</button>{/if}
            {#if !photo}<button on:click={()=>model?.reset()} aria-label={english?"Reset view":"시점 복원"}>↺</button>{/if}
        {:else}…{/if}
    </div>
    {#if item && model && !photo}<small>{english?"Approximate fit · side and back inferred":"추정 착장 · 옆면과 뒷면은 실제 사진이 아닙니다."}</small>{/if}
</div>
