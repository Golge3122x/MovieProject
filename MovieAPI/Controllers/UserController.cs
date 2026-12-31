using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class UserController(IUserService userService) : BaseController
    {
        IUserService _userService = userService;

        private async Task<bool> IsActiveAdmin()
        {
            // Oturum açıldıktan sonra yöneticinin rolü değişmiş olabilir.
            return ActiveRoleID && (await _userService.UserSELECT(ActiveUserID)).RoleID;
        }

        #region ..: USER LIST :..
        [Authorize]
        [HttpGet]
        public async Task<IActionResult> UserLIST()
        {
            try
            {
                if (!await IsActiveAdmin()) return Forbid();
                var result = await _userService.UserLIST();
                return Ok(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: USER SELECT :..
        [Authorize]
        [HttpGet]
        public async Task<IActionResult> UserSELECT(int userID)
        {
            try
            {
                if (userID != ActiveUserID && !await IsActiveAdmin()) return Forbid();
                var result = await _userService.UserSELECT(userID);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: USER SAVE :..
        [HttpPost]
        [AllowAnonymous]
        public async Task<IActionResult> UserSAVE([FromBody] UserSaveModel userSave)
        {
            try
            {
                var isRegistration = userSave.UserID == -1;
                if (isRegistration)
                {
                    if (userSave.RoleID.HasValue) return Forbid();
                    if (string.IsNullOrWhiteSpace(userSave.Password))
                        return BadRequest(new { errorMessage = "Kayıt için şifre gerekiyor." });
                }
                else
                {
                    if (User.Identity?.IsAuthenticated != true || ActiveUserID <= 0) return Unauthorized();
                    if ((userSave.UserID != ActiveUserID || userSave.RoleID.HasValue) && !await IsActiveAdmin())
                        return Forbid();
                    if (userSave.Password != null)
                        return BadRequest(new { errorMessage = "Bu işlemle şifre değiştirilemez." });
                }

                var result = await _userService.UserSAVE(ActiveUserID, userSave.UserID, userSave.UserName,
                    userSave.FirstName, userSave.LastName, userSave.Email, userSave.Password, userSave.RoleID);
                return Ok(result);
            }
            catch (Microsoft.Data.SqlClient.SqlException ex) when (ex.Number == 60003)
            {
                return Forbid();
            }
            catch (Microsoft.Data.SqlClient.SqlException ex) when (ex.Number == 8144 && userSave.RoleID.HasValue)
            {
                return BadRequest(new { errorMessage = "Rol değişikliği için spUserSAVE prosedürünün güncellenmesi gerekiyor." });
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: USER DELETE :..
        [Authorize]
        [HttpDelete]
        public async Task<IActionResult> UserDELETE(int userID)
        {
            try
            {
                if (!await IsActiveAdmin()) return Forbid();
                if (userID == ActiveUserID)
                    return BadRequest(new { errorMessage = "Kendi hesabınızı silemezsiniz." });
                var result = await _userService.UserDELETE(userID, ActiveUserID);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: USER LIKED MOVIE LIST :..
        [HttpGet]
        [Authorize]
        public async Task<IActionResult> UserLikedMoviesList()
        {
            try
            {
                var result = await _userService.UserLikedMovieLIST(ActiveUserID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        } 
        #endregion
    }
}
