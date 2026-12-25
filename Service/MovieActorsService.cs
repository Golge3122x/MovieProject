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
    public class MovieActorsService: IMovieActorsService
    {
        private readonly IMovieActorsRepository _movieActorsRepository;
        public MovieActorsService(IMovieActorsRepository movieActorsRepository)
        {
            _movieActorsRepository = movieActorsRepository;
        }
        public async Task<IEnumerable<MovieActorsListDTO>> MovieActorsLIST(int? movieID = null)
        {
            return await _movieActorsRepository.MovieActorsLIST(movieID);
        }
        public async Task<MovieActorsDTO> MovieActorsSELECT(int actorID, int movieID)
        {
            return await _movieActorsRepository.MovieActorsSELECT(actorID, movieID);
        }
        public async Task<ResultDTO> MovieActorsSAVE(int activeUserID, int actorID, int movieID, string characterName,
                                                     bool isNew, int oldMovieID, int oldActorID)
        {
            return await _movieActorsRepository.MovieActorsSAVE(activeUserID, actorID, movieID, characterName, isNew, oldMovieID, oldActorID);
        }
        public async Task<ResultDTO> MovieActorsDELETE(int activeUserID, int movieID, int actorID)
        {
            return await _movieActorsRepository.MovieActorsDELETE(activeUserID, movieID, actorID);
        }

    }
}
