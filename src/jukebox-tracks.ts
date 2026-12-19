type Track = {
	title: string;
	src: string;
	cover?: string;
};

export const jukeboxTracks: readonly Track[] = [
	{
		title: "Cherry Berry Merry",
		src: "/media/jukebox/cherry-berry-merry.flac",
	},
];
