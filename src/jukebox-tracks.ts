type Track = {
	title: string;
	src: string;
	artist?: string;
	duration?: string;
	cover?: string;
};

export const jukeboxTracks: readonly Track[] = [
	{
		title: "Cherry Berry Merry",
		src: "/media/jukebox/cherry-berry-merry.flac",
		artist: "ミツキヨ",
		duration: "2:11",
	},
];
