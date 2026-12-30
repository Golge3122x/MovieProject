namespace MovieProject.Services;

public sealed class MovieApiOptions
{
    public required Uri HttpUrl { get; init; }
    public required Uri HttpsUrl { get; init; }

    public Uri BaseUrl(bool https) => new((https ? HttpsUrl : HttpUrl).AbsoluteUri.TrimEnd('/') + "/");
}
