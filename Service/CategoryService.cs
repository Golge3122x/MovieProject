using Core.DTOs;
using Core.IRepository;
using Core.IService;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Service
{
    public class CategoryService: ICategoryService
    {
        private readonly ICategoryRepository _categoryRepository;
        public CategoryService(ICategoryRepository categoryRepository)
        {
            _categoryRepository = categoryRepository;
        }
        public async Task<IEnumerable<CategoryListDTO>> CategoryLIST()
        {
            return await _categoryRepository.CategoryLIST();
        }
        public async Task<CategoryDTO> CategorySELECT(int categoryID)
        {
            return await _categoryRepository.CategorySELECT(categoryID);
        }
        public async Task<ResultDTO> CategorySAVE(int activeUserID, int categoryID, string categoryName)
        {
            return await _categoryRepository.CategorySAVE(activeUserID, categoryID, categoryName);
        }
        public async Task<ResultDTO> CategoryDELETE(int categoryID, int activeUserID)
        {
            return await _categoryRepository.CategoryDELETE(categoryID, activeUserID);
        }
    }
}
