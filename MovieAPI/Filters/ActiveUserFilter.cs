using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Authorization;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Data.SqlClient;
using MovieAPI.Services;

namespace MovieAPI.Filters
{
    public class ActiveUserFilter : IAsyncAuthorizationFilter
    {
        private readonly IUserService _userService;

        public ActiveUserFilter(IUserService userService)
        {
            _userService = userService;
        }

        public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
        {
            if (context.Filters.Any(f => f is IAllowAnonymousFilter) ||
                context.HttpContext.GetEndpoint()?.Metadata.GetMetadata<IAllowAnonymous>() != null)
            {
                return;
            }

            if (context.HttpContext.User.Identity?.IsAuthenticated != true)
            {
                return;
            }

            var current = ClaimService.GetUserClaims(context.HttpContext.User);

            if (current == null)
            {
                context.Result = new UnauthorizedResult();
                return;
            }

            try
            {
                await _userService.UserCheck(current.UserID);
            }
            catch (SqlException ex) when (ex.Number == 60007)
            {
                context.Result = new ObjectResult(new
                {
                    errorMessage = "Kullanıcı aktif değil veya bulunamadı."
                })
                { StatusCode = 401 };
            }
        }
    }
}