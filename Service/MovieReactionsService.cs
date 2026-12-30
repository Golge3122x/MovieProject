using Core.DTOs;
using Core.IRepository;
using Core.IService;

namespace Service
{
    public class MovieReactionsService: IMovieReactionsService
    {
        private readonly IMovieReactionsRepository _movieReactionsRepository;
        public MovieReactionsService(IMovieReactionsRepository movieReactionsRepository)
        {
            _movieReactionsRepository = movieReactionsRepository;
        }
        public async Task<MovieReactionsDTO?> MovieReactionSELECT(int activeUserID, int movieID)
        {
            return await _movieReactionsRepository.MovieReactionSELECT(activeUserID, movieID);
        }
        public async Task<ResultDTO> MovieReactionSAVE(int activeUserID, int movieID, bool isLike)
        {
            return await _movieReactionsRepository.MovieReactionSAVE(activeUserID, movieID, isLike);
        }
        public async Task<ResultDTO> MovieReactionDELETE(int activeUserID, int movieID)
        {
            return await _movieReactionsRepository.MovieReactionDELETE(activeUserID, movieID);
        }

    }
}
