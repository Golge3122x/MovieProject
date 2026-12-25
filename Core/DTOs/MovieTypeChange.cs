namespace Core.DTOs;

// Yöneticinin onayladığı medya ile işlem sırasında silinen kayıtlar aynı olmalı.
public sealed class MovieTypeChange
{
    public string? VideoPath { get; set; }
    public string? PendingVideoPath { get; set; }
    public int[]? SeasonIDs { get; set; }
    public Dictionary<int, string?>? EpisodeVideos { get; set; }

    public bool Matches(bool toSeries, RemovedMedia[] removed)
    {
        if (toSeries)
            return removed is [{ SeasonID: 0, EpisodeID: 0 } film] && VideoPath == (film.VideoPath ?? "")
                && PendingVideoPath == film.PendingVideoPath;

        if (SeasonIDs == null || EpisodeVideos == null) return false;
        var seasons = SeasonIDs.ToHashSet();
        if (seasons.Count + EpisodeVideos.Count != removed.Length) return false;
        return removed.All(row => row.EpisodeID == 0
            ? seasons.Contains(row.SeasonID)
            : EpisodeVideos.TryGetValue(row.EpisodeID, out var path) && path == row.VideoPath);
    }
}

public sealed class RemovedMedia
{
    public string? PendingVideoPath { get; set; }
    public int SeasonID { get; set; }
    public int EpisodeID { get; set; }
    public string? VideoPath { get; set; }
    public string? PhotoPath { get; set; }
}

public sealed class MovieSaveResult : ResultDTO
{
    public RemovedMedia[] Removed { get; set; } = [];
}
