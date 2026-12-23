using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IRepository
{
    public interface IMovieCategoryRepository
    {
        Task<IEnumerable<MovieCategoryListDTO>> MovieCategoryLIST();
        Task<ResultDTO> MovieCategorySAVE(int movieID, int categoryID, int activeUserID, bool isNew, int oldMovieID, int oldCategoryID);
        Task<ResultDTO> MovieCategoryDELETE(int movieID, int categoryID, int activeUserID);
        Task<MovieCategoryDTO> MovieCategorySELECT(int movieID, int categoryID);
    }
}
