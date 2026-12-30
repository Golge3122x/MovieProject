using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/series")]
public sealed class SeriesController(IMovieApiClient api) : AjaxController(api)
{
    [HttpGet("{movieId:int:min(1)}")]
    public Task<IActionResult> Seasons(int movieId) => Send($"Series/Seasons?movieID={movieId}");

    [HttpGet("{movieId:int:min(1)}/manage")]
    public Task<IActionResult> Manage(int movieId) => Send($"Series/Manage?movieID={movieId}");

    [HttpPost("season")]
    public Task<IActionResult> SaveSeason() => Send("Series/SaveSeason");

    [HttpPost("episode")]
    public Task<IActionResult> SaveEpisode() => Send("Series/SaveEpisode");

    [HttpPut("episode/{id:int:min(1)}/publish")]
    public Task<IActionResult> Publish(int id) => Send($"Series/Publish?episodeID={id}");

    [HttpDelete("season/{id:int:min(1)}")]
    public Task<IActionResult> DeleteSeason(int id) => Send($"Series/DeleteSeason?seasonID={id}");

    [HttpDelete("episode/{id:int:min(1)}")]
    public Task<IActionResult> DeleteEpisode(int id) => Send($"Series/DeleteEpisode?episodeID={id}");
}
