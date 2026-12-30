using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using MovieAPI.Models;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[Controller]/[Action]")]
    public class DirectorController(IDirectorService directorService) : BaseController
    {
        IDirectorService _directorService = directorService;

        #region ..: DIRECTOR LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> DirectorList()
        {
            try
            {
                var result = await _directorService.DirectorLIST();
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: DIRECTOR SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> DirectorSelect(int directorID)
        {
            try
            {
                var result = await _directorService.DirectorSELECT(directorID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: DIRECTOR SAVE :..
        [HttpPost]
        [Authorize]
        public async Task<IActionResult> DirectorSave([FromBody] DirectorSaveModel model)
        {
            try
            {
                var result = await _directorService.DirectorSAVE(ActiveUserID, model.DirectorID, model.FirstName, model.LastName, model.Biography,
                                                                model.BirthDate, model.PhotoPath);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: DIRECTOR DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> DirectorDelete(int directorID)
        {
            try
            {
                var result = await _directorService.DirectorDELETE(ActiveUserID, directorID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
    } 
    #endregion
}
