using Core.DTOs;
using Core.IService;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;
using MovieAPI.Services;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class AuthController(IConfiguration configuration, IUserService userService) : BaseController
    {
        private readonly IConfiguration _configuration = configuration;
        private readonly IUserService _userService = userService;

        #region ..: LOGIN :..
        [HttpPost]
        public async Task<IActionResult> Login([FromBody] LoginModel login)
        {
            try
            {
                var user = await _userService.Login(login.UserName, login.Password);

                var token = TokenService.GenerateToken(_configuration, user);

                return Ok200(token);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: LOGOUT :..
        [HttpPost]
        public async Task<IActionResult> Logout([FromBody] LogoutModel logout)
        {
            try
            {
                await _userService.UserLogout(ActiveUserID, logout.RefreshToken, logout.LogoutAllDevices);
                return Ok200(null);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: REFRESH TOKEN CHECK :..
        [HttpPost]
        public async Task<IActionResult> RefreshTokenCheck([FromBody] RefreshTokenCheckModel refreshTokenCheck)
        {
            try
            {
                var userPrincipal = ClaimService.GetPrincipalFromExpiredToken(_configuration, refreshTokenCheck.AccessToken) ?? throw new Exception("Invalid token");
                var user = ClaimService.GetUserClaims(userPrincipal);
                var newRefreshToken = await _userService.RefreshTokenCheck(refreshTokenCheck.RefreshToken, user.UserID);

                LoginDTO loginUser = new()
                {
                    UserID = user.UserID,
                    UserName = user.UserName,
                    FullName = user.FullName,
                    RefreshToken = newRefreshToken.RefreshToken,
                    RoleID = user.RoleID,
                };
                return Ok200(loginUser);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion
    }
}
