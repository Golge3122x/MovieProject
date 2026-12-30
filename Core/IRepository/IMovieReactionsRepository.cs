using Core.DTOs;

namespace Core.IRepository
{
    public interface IMovieReactionsRepository
    {
        Task<MovieReactionsDTO?> MovieReactionSELECT(int activeUserID, int movieID);
        Task<ResultDTO> MovieReactionSAVE(int activeUserID, int movieID, bool isLike);
        Task<ResultDTO> MovieReactionDELETE(int activeUserID, int movieID);
    }
}
