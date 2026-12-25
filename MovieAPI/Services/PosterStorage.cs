using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats;
using SixLabors.ImageSharp.Formats.Jpeg;
using SixLabors.ImageSharp.Processing;

namespace MovieAPI.Services;

public sealed class PosterStorage(IWebHostEnvironment environment, IConfiguration configuration, ILogger<PosterStorage> logger)
{
    public const int MaxBytes = 5 * 1024 * 1024;
    private const string Prefix = "/Movie/Poster/";
    private readonly string directory = configuration["Posters:Directory"]
        ?? Path.Combine(environment.ContentRootPath, "App_Data", "Posters");

    public string FilePath(Guid key) => Path.Combine(directory, key.ToString("N") + ".jpg");

    public static bool IsStored(string? path, out Guid key)
    {
        key = default;
        return path != null && path.StartsWith(Prefix, StringComparison.Ordinal)
            && Guid.TryParseExact(path[Prefix.Length..], "N", out key);
    }

    public async Task<string> SaveAsync(IFormFile file, bool portrait = false)
    {
        if (file.Length is <= 0 or > MaxBytes)
            throw new InvalidDataException("Kapak fotoğrafı boyutu en fazla 5 MB olabilir.");

        await using var stream = file.OpenReadStream();
        var options = new DecoderOptions { MaxFrames = 1 };
        var info = await Image.IdentifyAsync(options, stream);
        if (info.Metadata.DecodedImageFormat?.DefaultMimeType is not ("image/jpeg" or "image/png" or "image/webp"))
            throw new InvalidDataException("JPG, PNG veya WebP biçiminde bir kapak fotoğrafı seçin.");
        if ((long)info.Width * info.Height > 24_000_000 || Math.Max(info.Width, info.Height) > 10000)
            throw new InvalidDataException("Kapak fotoğrafının çözünürlüğü çok yüksek. Daha küçük bir görsel seçin.");

        stream.Position = 0;
        using var image = await Image.LoadAsync(options, stream);
        image.Mutate(edit => edit.AutoOrient().BackgroundColor(Color.Black));
        var limit = portrait ? new Size(512, 640) : new Size(1080, 1620);
        if (image.Width > limit.Width || image.Height > limit.Height)
            image.Mutate(edit => edit.Resize(new ResizeOptions { Mode = ResizeMode.Max, Size = limit }));

        Directory.CreateDirectory(directory);
        var key = Guid.NewGuid();
        var path = FilePath(key);
        try
        {
            await image.SaveAsJpegAsync(path, new JpegEncoder { Quality = 88, SkipMetadata = true });
            return Prefix + key.ToString("N");
        }
        catch
        {
            Delete(key);
            throw;
        }
    }

    public async Task RemoveUnusedAsync(string? previous, Core.IService.IMovieService movies)
    {
        if (!IsStored(previous, out var key)) return;
        try
        {
            if (!await movies.IsPosterInUse(previous!)) Delete(key);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Eski fotoğrafın kullanım durumu kontrol edilemedi.");
        }
    }

    public void Delete(Guid key)
    {
        try
        {
            File.Delete(FilePath(key));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.LogWarning(ex, "Kapak fotoğrafı dosyası silinemedi. {Key}", key);
        }
    }
}
