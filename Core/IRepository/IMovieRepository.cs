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
        Task<int[]> ShowcaseList();
        Task<bool> SaveShowcase(int[] movieIds, int[] previousIds, int activeUserID);
        Task<MovieDTO> MovieSELECT(int movieID);
        Task<bool> IsPosterInUse(string photoPath);
        Task<ResultDTO> MovieSAVE(int movieID, string movieName, string description, string photoPath, decimal movieIMDBPoint, int activeUserID, int[]? categoryIDs = null);
        Task<ResultDTO> MovieDELETE(int movieID, int activeUserID);
       
    }
}
