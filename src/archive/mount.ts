import { type Component, mount, unmount } from "svelte";
import Archive from "./Archive.svelte";

export function openArchive(
	target: HTMLElement,
	props: {
		frame: number;
		editing: boolean;
		push: (back: () => void) => void;
		back: () => void;
	},
) {
	// Astro's language service presents .svelte files as single-argument JSX functions.
	const component = mount(Archive as unknown as Component<typeof props>, {
		target,
		props,
	});
	return () => unmount(component);
}
