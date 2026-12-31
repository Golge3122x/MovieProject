using Core.DTOs;
using Core.IService;
using Core.IRepository;

namespace Service
{
    public class MovieDirectorService(IMovieDirectorRepository repository) : IMovieDirectorService
    {
        public Task<IEnumerable<MovieDirectorListDTO>> MovieDirectorLIST(int? movieID = null) =>
            repository.MovieDirectorLIST(movieID);

        public Task<MovieDirectorDTO> MovieDirectorSELECT(int directorID, int movieID) =>
            repository.MovieDirectorSELECT(directorID, movieID);

        public Task<ResultDTO> MovieDirectorSAVE(int activeUserID, int directorID, int movieID, bool isNew, int oldMovieID, int oldDirectorID) =>
            repository.MovieDirectorSAVE(activeUserID, directorID, movieID, isNew, oldMovieID, oldDirectorID);

        public Task<ResultDTO> MovieDirectorDELETE(int activeUserID, int movieID, int directorID) =>
            repository.MovieDirectorDELETE(activeUserID, movieID, directorID);
    }
}
