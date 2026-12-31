using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IRepository
{
    public interface IMovieDirectorRepository
    {
        Task<IEnumerable<MovieDirectorListDTO>> MovieDirectorLIST(int? movieID = null);
        Task<MovieDirectorDTO> MovieDirectorSELECT(int directorID, int movieID);
        Task<ResultDTO> MovieDirectorSAVE(int activeUserID, int directorID, int movieID, bool isNew, int oldMovieID, int oldDirectorID);
        Task<ResultDTO> MovieDirectorDELETE(int activeUserID, int movieID, int directorID);
    }
}
