using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/showcase")]
public sealed class ShowcaseController(IMovieApiClient api) : AjaxController(api)
{
    [HttpGet]
    public Task<IActionResult> List() => Send("Movie/Showcase");

    [HttpPut]
    public Task<IActionResult> Save() => Send("Movie/SaveShowcase");
}
