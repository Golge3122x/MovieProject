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
    public class MovieService : IMovieService
    {
        private readonly IMovieRepository _movieRepository;
        public MovieService(IMovieRepository movieRepository)
        {
            _movieRepository = movieRepository;
        }
        public async Task<IEnumerable<MovieListDTO>> MovieLIST()
        {
            return await _movieRepository.MovieLIST();
        }
        public async Task<MovieDTO> MovieSELECT(int movieID)
        {
            return await _movieRepository.MovieSELECT(movieID);
        }
        public Task<bool> IsPosterInUse(string photoPath) => _movieRepository.IsPosterInUse(photoPath);
        public Task<int[]> ShowcaseList() => _movieRepository.ShowcaseList();
        public Task<bool> SaveShowcase(int[] movieIds, int[] previousIds, int activeUserID)
            => _movieRepository.SaveShowcase(movieIds, previousIds, activeUserID);

        public async Task<ResultDTO> MovieSAVE(int movieID, string movieName, string description, string photoPath, decimal movieIMDBPoint, int activeUserID, int[]? categoryIDs = null)
        {
            return await _movieRepository.MovieSAVE(movieID, movieName, description, photoPath, movieIMDBPoint, activeUserID, categoryIDs);
        }
        public async Task<ResultDTO> MovieDELETE(int movieID, int activeUserID)
        {
            return await _movieRepository.MovieDELETE(movieID, activeUserID);
        }
    }
}
