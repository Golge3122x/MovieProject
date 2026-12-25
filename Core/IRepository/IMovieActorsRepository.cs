using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IRepository
{
    public interface IMovieActorsRepository
    {
        Task<IEnumerable<MovieActorsListDTO>> MovieActorsLIST(int? movieID = null);
        Task<MovieActorsDTO> MovieActorsSELECT(int actorID, int movieID);
        Task<ResultDTO> MovieActorsSAVE(int activeUserID, int actorID, int movieID, string characterName,
                                        bool isNew, int oldMovieID, int oldActorID);
        Task<ResultDTO> MovieActorsDELETE(int activeUserID, int movieID, int actorID);

    }
}
