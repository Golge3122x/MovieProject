using System.ComponentModel.DataAnnotations;

namespace Core.DTOs;

public class SeasonDTO
{
    public int SeasonID { get; set; } = -1;
    [Range(1, int.MaxValue)] public int MovieID { get; set; }
    [Range(1, 9999)] public int SeasonNumber { get; set; }
    [MaxLength(255)] public string? SeasonName { get; set; }
    public string? Description { get; set; }
    public DateTime? ReleaseDate { get; set; }
    public string? PhotoPath { get; set; }
    public List<EpisodeDTO> Episodes { get; } = [];
}

public class EpisodeDTO
{
    public int EpisodeID { get; set; } = -1;
    [Range(1, int.MaxValue)] public int SeasonID { get; set; }
    [Range(1, 9999)] public int EpisodeNumber { get; set; }
    [Required, MaxLength(255)] public string EpisodeName { get; set; } = "";
    public string? Description { get; set; }
    [Range(0,10)] public decimal? EpisodeIMDBPoint { get; set; }
    public DateTime? ReleaseDate { get; set; }
    public string? PhotoPath { get; set; }
    public string? VideoPath { get; set; }
    public int? DurationSeconds { get; set; }
    public bool IsPublished { get; set; }
}

public sealed class EpisodeVideoDTO
{
    public int MovieID { get; set; }
    public string MovieName { get; set; } = "";
    public int SeasonNumber { get; set; }
    public int EpisodeID { get; set; }
    public int EpisodeNumber { get; set; }
    public string EpisodeName { get; set; } = "";
    public string? VideoPath { get; set; }
    public bool IsPublished { get; set; }
}

public class SeriesSaveResult
{
    public int Result { get; set; }
    public string? PreviousPhoto { get; set; }
}
