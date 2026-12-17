using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using MovieAPI.Services;

namespace MovieAPI.Controllers
{
    public abstract class BaseController : ControllerBase
    {
        protected int ActiveUserID => ClaimService.GetUserClaims(HttpContext.User)?.UserID ?? -1;
        protected string ActiveUserName => ClaimService.GetUserClaims(HttpContext.User)?.UserName ?? string.Empty;
        protected string ActiveFullName => ClaimService.GetUserClaims(HttpContext.User)?.FullName ?? string.Empty;
        protected bool ActiveRoleID => ClaimService.GetUserClaims(HttpContext.User)?.RoleID ?? false;

        protected IActionResult Ok200(object? data)
        {
            return new ObjectResult(new { succes = true, data }) { StatusCode = 200 };
        }

        protected IActionResult HandleException(Exception ex, int? customErrorCode = null)
        {
            if (ex is SqlException)
            {
                return new ObjectResult(new { success = false, databaseError = true, errorMessage = ex.Message }) { StatusCode = customErrorCode ?? 500 };
            }
            return new ObjectResult(new { success = false, databaseError = false, errorMessage = ex.Message }) { StatusCode = customErrorCode ?? 500 };
        }



    }
}
