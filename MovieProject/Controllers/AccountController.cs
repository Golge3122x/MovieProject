using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/account")]
public sealed class AccountController(IMovieApiClient api) : AjaxController(api)
{
    [HttpPost("login")]
    public Task<IActionResult> Login() => Send("Auth/Login");

    [HttpPost("logout")]
    public Task<IActionResult> Logout() => Send("Auth/Logout");

    [HttpPost("register")]
    public Task<IActionResult> Register() => Send("User/UserSAVE");
}
