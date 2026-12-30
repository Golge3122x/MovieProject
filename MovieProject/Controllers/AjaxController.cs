using System.Net.Http.Headers;
using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[ApiController]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public abstract class AjaxController(IMovieApiClient api) : Controller
{
    protected async Task<IActionResult> Send(string endpoint)
    {
        // Hedefi her zaman action belirler. Kullanıcıdan bir sunucu adresi alınmaz.
        using var message = new HttpRequestMessage(HttpMethod.Parse(Request.Method), endpoint);
        if (AuthenticationHeaderValue.TryParse(Request.Headers.Authorization, out var auth)
            && auth.Scheme.Equals("Bearer", StringComparison.OrdinalIgnoreCase))
            message.Headers.Authorization = auth;

        if (!HttpMethods.IsGet(Request.Method) && Request.ContentLength != 0 && Request.ContentType != null)
        {
            if (!MediaTypeHeaderValue.TryParse(Request.ContentType, out var type) ||
                type.MediaType is not ("application/json" or "multipart/form-data"))
                return StatusCode(StatusCodes.Status415UnsupportedMediaType);

            // FormData sınırını koru. JSON ve dosya gövdelerini yeniden oluşturma.
            if (Request.Body.CanSeek) Request.Body.Position = 0;
            message.Content = new StreamContent(Request.Body);
            message.Content.Headers.ContentType = type;
            message.Content.Headers.ContentLength = Request.ContentLength;
        }

        var reply = await api.SendAsync(message, HttpContext.RequestAborted);
        return new ContentResult
        {
            StatusCode = reply.Status,
            ContentType = "application/json; charset=utf-8",
            Content = reply.Json
        };
    }
}
