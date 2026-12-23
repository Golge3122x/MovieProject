using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;
using Service;
using System.ComponentModel.Design;
using System.Xml.Linq;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class CommentController(ICommentService commentService) : BaseController
    {
        ICommentService _commentService = commentService;

        #region ..: COMMENT LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> CommentList(int? movieID = null)
        {
            try
            {
                var result = await _commentService.CommentLIST(movieID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: COMMENT SAVE :..
        [HttpPost]
        [Authorize]
        public async Task<IActionResult> CommentSave([FromBody] CommentSaveModel CommentSave)
        {
            try
            {
                var result = await _commentService.CommentSAVE(CommentSave.CommentID, ActiveUserID, CommentSave.MovieID, CommentSave.CommentTitle, CommentSave.Comment);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: COMMENT DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> CommentDelete(int commentID)
        {
            try
            {
                var result = await _commentService.CommentDELETE(commentID, ActiveUserID);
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
