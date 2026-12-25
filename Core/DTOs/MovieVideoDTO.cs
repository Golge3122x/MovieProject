namespace Core.DTOs;

// Yalnızca yönetim ve video işleme sırasında kullanılır.
public sealed class MovieVideoDTO
{
    public int MovieID { get; set; }
    public string? MovieName { get; set; }
    public string? VideoPath { get; set; }
    public string? PendingVideoPath { get; set; }
    public string CurrentPath => PendingVideoPath ?? VideoPath ?? "";
}
