using Microsoft.Extensions.Options;
using MovieProject.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews();
builder.Services.AddOptions<MovieApiOptions>()
    .BindConfiguration("MovieApi")
    .Validate(o => o.HttpUrl is { IsAbsoluteUri: true, Scheme: "http" }
        && o.HttpsUrl is { IsAbsoluteUri: true, Scheme: "https" }, "MovieApi adresleri geçersiz.")
    .ValidateOnStart();
builder.Services.AddHttpContextAccessor();
builder.Services.AddHttpClient<IMovieApiClient, MovieApiClient>((services, client) =>
    {
        var context = services.GetRequiredService<IHttpContextAccessor>().HttpContext;
        var options = services.GetRequiredService<IOptions<MovieApiOptions>>().Value;
        client.BaseAddress = options.BaseUrl(context?.Request.IsHttps ?? true);
        client.Timeout = TimeSpan.FromSeconds(60);
        client.DefaultRequestHeaders.Accept.ParseAdd("application/json");
    })
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler
    {
        UseCookies = false,
        AllowAutoRedirect = false
    });

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseRouting();

app.UseAuthorization();

app.MapStaticAssets();
app.MapControllers();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();

app.MapFallback("ajax/{**path}", () => Results.NotFound(new { errorMessage = "İşlem bulunamadı." }));
app.MapFallbackToController("{**path}", "PageNotFound", "Home");

app.Run();
