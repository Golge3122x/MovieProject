using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/users")]
public sealed class UsersController(IMovieApiClient api) : AjaxController(api)
{
    [HttpGet]
    public Task<IActionResult> List() => Send("User/UserLIST");

    [HttpGet("liked-movies")]
    public Task<IActionResult> LikedMovies() => Send("User/UserLikedMoviesList");

    [HttpGet("{id:int:min(1)}")]
    public Task<IActionResult> Get(int id) => Send($"User/UserSELECT?userID={id}");

    [HttpPost]
    public Task<IActionResult> Save() => Send("User/UserSAVE");

    [HttpDelete("{id:int:min(1)}")]
    public Task<IActionResult> Delete(int id) => Send($"User/UserDELETE?userID={id}");
}
