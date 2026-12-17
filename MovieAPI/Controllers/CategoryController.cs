using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class CategoryController(ICategoryService categoryService) : BaseController
    {
        ICategoryService _categoryService = categoryService;

        #region ..: CATEGORY LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> CategoryLIST()
        {
            try
            {
                var result = await _categoryService.CategoryLIST();
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }

        }
        #endregion

        #region ..: CATEGORY SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> CategorySELECT(int categoryID)
        {
            try
            {
                var result = await _categoryService.CategorySELECT(categoryID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: CATEGORY SAVE :..
        [HttpPost]
        [Authorize]
        public async Task<IActionResult> CategorySAVE([FromBody] CategorySaveModel categorySave)
        {
            try
            {
                var result = await _categoryService.CategorySAVE(ActiveUserID, categorySave.CategoryID, categorySave.CategoryName);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: CATEGORY DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> CategoryDELETE(int categoryID)
        {
            try
            {
                var result = await _categoryService.CategoryDELETE(categoryID, ActiveUserID);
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
