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

        #region ..: USER LIST :..
        [Authorize]
        [HttpGet]
        public async Task<IActionResult> UserLIST()
        {
            try
            {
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
                var result = await _userService.UserSAVE(ActiveUserID, userSave.UserID, userSave.UserName, userSave.FirstName, userSave.LastName, userSave.Email, userSave.Password);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: USER DELETE :..
        [HttpDelete]
        public async Task<IActionResult> UserDELETE(int userID)
        {
            try
            {
                var result = await _userService.UserDELETE(userID, ActiveUserID);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

    }
}
