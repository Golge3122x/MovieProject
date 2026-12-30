using Microsoft.AspNetCore.Mvc;

namespace MovieProject.Controllers;

public sealed class AdminController : Controller
{
    // Şablonda veri yok. Yetki gereken işlemleri MovieAPI, JWT ile doğrular.
    [HttpGet("panels/admin")]
    public IActionResult Panel() => PartialView("_AdminPanel");
}
