using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IService
{
    public interface ICategoryService
    {
        Task<IEnumerable<CategoryListDTO>> CategoryLIST();
        Task<CategoryDTO> CategorySELECT(int categoryID);
        Task<ResultDTO> CategorySAVE(int activeUserID, int categoryID, string categoryName);
        Task<ResultDTO> CategoryDELETE(int categoryID, int activeUserID);
    }
}
