using Core.DTOs;

namespace MovieAPI.Services;

// Oynatma adresindeki EpisodeID sabittir. Diskteki adlar düzenleme ile değişebilir.
internal sealed class EpisodeFolders(string root, ILogger logger)
{
    private readonly Dictionary<int, string> paths = [];
    private readonly object gate = new();
    private static readonly EnumerationOptions Children = new()
    {
        AttributesToSkip = FileAttributes.ReparsePoint,
        IgnoreInaccessible = false
    };

    public void Index()
    {
        foreach (var show in Directory.EnumerateDirectories(root, "* - *", Children))
        foreach (var season in Directory.EnumerateDirectories(show, "Sezon *", Children))
        foreach (var episode in Directory.EnumerateDirectories(season, "Bolum *", Children))
        {
            var name = Path.GetFileName(episode);
            int start = name.LastIndexOf('[');
            if (start < 0 || !name.EndsWith(']') || !int.TryParse(name[(start + 1)..^1], out int id)) continue;
            if (!paths.TryAdd(id, episode))
                logger.LogWarning("Bölüm için birden fazla klasör bulundu: {EpisodeID}", id);
        }
    }

    private string Current(int id) => paths.TryGetValue(id, out var path) ? path : Path.Combine(root, id.ToString());

    public string Media(int id, Guid version)
    {
        lock (gate) return Path.Combine(Current(id), version.ToString("N"));
    }

    private string Destination(EpisodeVideoDTO row)
    {
        var name = string.Join("_", row.MovieName.Split(Path.GetInvalidFileNameChars()));
        if (name.Length > 60) name = name[..(char.IsHighSurrogate(name[59]) ? 59 : 60)];
        name = name.Trim().TrimEnd('.', ' ');
        return Path.Combine(root, $"{row.MovieID} - {(name.Length > 0 ? name : "Dizi")}",
            $"Sezon {row.SeasonNumber:D2}", $"Bolum {row.EpisodeNumber:D2} [{row.EpisodeID}]");
    }

    public void Organize(EpisodeVideoDTO row)
    {
        lock (gate)
        {
            var current = Current(row.EpisodeID);
            var destination = Destination(row);
            if (current == destination || !Directory.Exists(current)) return;
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(destination)!);
                Directory.Move(current, destination);
                paths[row.EpisodeID] = destination;
                Prune(Path.GetDirectoryName(current)!);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                logger.LogWarning(ex, "Bölüm klasörü taşınamadı, önceki yol kullanılacak: {Path}", current);
            }
        }
    }

    public void Store(EpisodeVideoDTO row, Guid version, string output)
    {
        lock (gate)
        {
            var folder = Current(row.EpisodeID);
            if (!Directory.Exists(folder)) folder = Destination(row);
            Directory.CreateDirectory(folder);
            var media = Path.Combine(folder, version.ToString("N"));
            Directory.Move(output, media);
            paths[row.EpisodeID] = folder;
        }
    }

    public void RemoveEmpty(int id)
    {
        lock (gate)
        {
            var path = Current(id);
            Prune(path);
            if (!Directory.Exists(path)) paths.Remove(id);
        }
    }

    private void Prune(string folder)
    {
        while (folder != root)
        {
            try { Directory.Delete(folder, recursive: false); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { break; }
            folder = Path.GetDirectoryName(folder)!;
        }
    }
}
