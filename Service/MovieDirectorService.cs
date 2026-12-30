using Core.DTOs;
using Core.IService;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Service
{
    public class MovieDirectorService: IMovieDirectorService
    {
        private readonly IMovieDirectorService _movieDirectorService;

        public MovieDirectorService(IMovieDirectorService movieDirectorService)
        {
            _movieDirectorService = movieDirectorService;
        }

        public async Task<IEnumerable<MovieDirectorListDTO>> MovieDirectorLIST()
        {
            return await _movieDirectorService.MovieDirectorLIST();
        }
        public async Task<MovieDirectorDTO> MovieDirectorSELECT(int directorID, int movieID)
        {
            return await _movieDirectorService.MovieDirectorSELECT(directorID, movieID);
        }
        public async Task<ResultDTO> MovieDirectorSAVE(int activeUserID, int directorID, int movieID, bool isNew, int oldMovieID, int oldDirectorID)
        {
            return await _movieDirectorService.MovieDirectorSAVE(activeUserID, directorID, movieID, isNew, oldMovieID, oldDirectorID);
        }
        public async Task<ResultDTO> MovieDirectorDELETE(int activeUserID, int movieID, int directorID)
        {
            return await _movieDirectorService.MovieDirectorDELETE(activeUserID, movieID, directorID);
        }

    }
}
