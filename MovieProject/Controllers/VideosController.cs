using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/videos")]
public sealed class VideosController(IMovieApiClient api) : AjaxController(api)
{
    [HttpGet("active")]
    public Task<IActionResult> Active([FromQuery] bool episodes) =>
        Send($"Video/Active?includeReady=true&episodes={episodes}");

    [HttpGet("{kind:regex(^(movie|episode)$)}/{id:int:min(1)}")]
    public Task<IActionResult> Status(string kind, int id) => Send($"Video/Status?{kind}ID={id}");

    [HttpPost("{kind:regex(^(movie|episode)$)}/{id:int:min(1)}/cancel/{jobId:guid}")]
    public Task<IActionResult> Cancel(string kind, int id, Guid jobId) =>
        Send($"Video/Cancel?{kind}ID={id}&jobID={jobId}");

    [HttpPut("movie/{id:int:min(1)}/publish")]
    public Task<IActionResult> Publish(int id) => Send($"Video/Publish?movieID={id}");

    [HttpDelete("{kind:regex(^(movie|episode)$)}/{id:int:min(1)}")]
    public Task<IActionResult> Delete(string kind, int id, [FromQuery] bool pending) =>
        Send($"Video/Delete?{kind}ID={id}&pending={pending}");
}
