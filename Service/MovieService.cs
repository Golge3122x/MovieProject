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
        public Task<IEnumerable<MovieActivityDTO>> ActivityList() => _movieRepository.ActivityList();

        public async Task<MovieDTO> MovieSELECT(int movieID)
        {
            return await _movieRepository.MovieSELECT(movieID);
        }
        public Task<bool> IsPosterInUse(string photoPath) => _movieRepository.IsPosterInUse(photoPath);
        public Task<MovieVideoDTO?> MovieVideo(int movieID) => _movieRepository.MovieVideo(movieID);
        public Task<IEnumerable<MovieVideoDTO>> PendingVideos(int activeUserID) => _movieRepository.PendingVideos(activeUserID);
        public Task<MovieVideoDTO?> PrepareVideo(int movieID, string previousPath, string path, int activeUserID)
            => _movieRepository.PrepareVideo(movieID, previousPath, path, activeUserID);
        public Task<MovieVideoDTO?> PublishVideo(int movieID, string expectedPath, int activeUserID)
            => _movieRepository.PublishVideo(movieID, expectedPath, activeUserID);
        public Task<int[]> ShowcaseList() => _movieRepository.ShowcaseList();
        public Task<bool> SaveShowcase(int[] movieIds, int[] previousIds, int activeUserID)
            => _movieRepository.SaveShowcase(movieIds, previousIds, activeUserID);

        public async Task<MovieSaveResult> MovieSAVE(int movieID, string movieName, string description, string photoPath, string videoPath, decimal movieIMDBPoint, int activeUserID, int[]? categoryIDs = null, MovieRoleDTO[]? cast = null, bool? isSeries = null, MovieTypeChange? typeChange = null, int[]? directorIDs = null)
        {
            return await _movieRepository.MovieSAVE(movieID, movieName, description, photoPath, videoPath,
                movieIMDBPoint, activeUserID, categoryIDs, cast, isSeries, typeChange, directorIDs);
        }
        public Task<string?> DeleteVideo(int? movieID, int? episodeID, string expectedPath, int activeUserID, bool pending)
            => _movieRepository.DeleteVideo(movieID, episodeID, expectedPath, activeUserID, pending);
        public async Task<MovieSaveResult> MovieDELETE(int movieID, int activeUserID)
        {
            return await _movieRepository.MovieDELETE(movieID, activeUserID);
        }
    }
}
