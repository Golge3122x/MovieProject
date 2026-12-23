using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IRepository
{
    public interface IMovieRepository
    {
        Task<IEnumerable<MovieListDTO>> MovieLIST();
        Task<MovieDTO> MovieSELECT(int movieID);
        Task<ResultDTO> MovieSAVE(int movieID, string movieName, string description, string photoPath, decimal movieIMDBPoint, int activeUserID);
        Task<ResultDTO> MovieDELETE(int movieID, int activeUserID);
       
    }
}