export function seasonTitle(season) {
    const number = season.seasonNumber + ". Sezon";
    return season.seasonName && season.seasonName !== number
        ? number + " · " + season.seasonName
        : number;
}

export function episodeDetails(episode) {
    const seconds = episode.durationSeconds;
    const details = [];
    if (seconds) {
        details.push(seconds < 60 ? seconds + " sn" : Math.round(seconds / 60) + " dk");
    }
    if (episode.releaseDate) {
        const date = new Date(episode.releaseDate);
        details.push(date.toLocaleDateString("tr-TR", { dateStyle: "medium" }));
    }
    if (episode.episodeIMDBPoint != null) {
        details.push("IMDb " + episode.episodeIMDBPoint.toFixed(1));
    }
    return details.join("   ·   ");
}
