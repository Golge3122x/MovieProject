using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/comments")]
public sealed class CommentsController(IMovieApiClient api) : AjaxController(api)
{
    [HttpGet("movie/{movieId:int:min(1)}")]
    public Task<IActionResult> List(int movieId) => Send($"Comment/CommentList?movieID={movieId}");

    [HttpPost]
    public Task<IActionResult> Save() => Send("Comment/CommentSave");

    [HttpDelete("{id:int:min(1)}")]
    public Task<IActionResult> Delete(int id) => Send($"Comment/CommentDelete?commentID={id}");
}
