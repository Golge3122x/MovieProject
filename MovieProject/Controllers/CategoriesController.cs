using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/categories")]
public sealed class CategoriesController(IMovieApiClient api) : AjaxController(api)
{
    [HttpGet]
    public Task<IActionResult> List() => Send("Category/CategoryList");

    [HttpGet("movies")]
    public Task<IActionResult> MovieLinks() => Send("MovieCategory/MovieCategoryList");

    [HttpGet("{id:int:min(1)}")]
    public Task<IActionResult> Get(int id) => Send($"Category/CategorySelect?categoryID={id}");

    [HttpPost]
    public Task<IActionResult> Save() => Send("Category/CategorySave");

    [HttpDelete("{id:int:min(1)}")]
    public Task<IActionResult> Delete(int id) => Send($"Category/CategoryDelete?categoryID={id}");
}
