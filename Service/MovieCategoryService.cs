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
    public class MovieCategoryService : IMovieCategoryService
    {
        private readonly IMovieCategoryRepository _movieCategoryRepository;
        public MovieCategoryService(IMovieCategoryRepository movieCategoryRepository)
        {
            _movieCategoryRepository = movieCategoryRepository;
        }
        public async Task<IEnumerable<MovieCategoryListDTO>> MovieCategoryLIST()
        {
            return await _movieCategoryRepository.MovieCategoryLIST();
        }
        public async Task<ResultDTO> MovieCategorySAVE(int movieID, int categoryID, int activeUserID, bool isNew, int oldMovieID, int oldCategoryID)
        {
            return await _movieCategoryRepository.MovieCategorySAVE(movieID, categoryID,activeUserID, isNew, oldMovieID, oldCategoryID);
        }
        public async Task<ResultDTO> MovieCategoryDELETE(int movieID, int categoryID, int activeUserID)
        {
            return await _movieCategoryRepository.MovieCategoryDELETE(movieID, categoryID, activeUserID);
        }
        public async Task<MovieCategoryDTO> MovieCategorySELECT(int movieID, int categoryID)
        {
            return await _movieCategoryRepository.MovieCategorySELECT(movieID, categoryID);
        }
    }
}
