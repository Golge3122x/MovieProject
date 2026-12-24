using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;

namespace MovieAPI.Controllers
{
    public class ActorController(IActorService actorService) : BaseController
    {
        IActorService _actorService = actorService;

        #region ..: ACTOR LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> ActorList()
        {
            try
            {
                var result = await _actorService.ActorLIST();
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: ACTOR SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> ActorSelect(int actorID)
        {
            try
            {
                var result = await _actorService.ActorSELECT(actorID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: ACTOR SAVE :..
        [HttpPost]
        [Authorize]
        public async Task<IActionResult> ActorSave([FromBody] ActorSaveModel actorSave)
        {
            try
            {
                var result = await _actorService.ActorSAVE(ActiveUserID, actorSave.ActorId, actorSave.FirstName, actorSave.LastName, actorSave.Biography,
                                                           actorSave.BirthDate, actorSave.PhotoPath);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: ACTOR DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> ActorDelete(int actorID)
        {
            try
            {
                var result = await _actorService.ActorDELETE(ActiveUserID, actorID);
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
