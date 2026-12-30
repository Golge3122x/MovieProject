namespace MovieProject.Services;

public interface IMovieApiClient
{
    Task<ApiReply> SendAsync(HttpRequestMessage message, CancellationToken cancellation);
}

public sealed record ApiReply(int Status, string Json);

public sealed class MovieApiClient(HttpClient client, ILogger<MovieApiClient> logger) : IMovieApiClient
{
    public async Task<ApiReply> SendAsync(HttpRequestMessage message, CancellationToken cancellation)
    {
        try
        {
            using var response = await client.SendAsync(message, cancellation);
            var status = (int)response.StatusCode;
            if (response.Content.Headers.ContentType?.MediaType?.EndsWith("json", StringComparison.OrdinalIgnoreCase) == true)
                return new(status, await response.Content.ReadAsStringAsync(cancellation));

            // Örneğin JWT doğrulaması gövdesiz 401 veya 403 döndürebilir.
            return new(status >= 400 ? status : 502, """{"errorMessage":"İşlem tamamlanamadı."}""");
        }
        catch (OperationCanceledException) when (!cancellation.IsCancellationRequested)
        {
            return new(504, """{"errorMessage":"İstek zaman aşımına uğradı."}""");
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "MovieAPI bağlantı hatası. {Endpoint}", message.RequestUri?.AbsolutePath);
            return new(502, """{"errorMessage":"Film servisine ulaşılamadı."}""");
        }
    }
}
