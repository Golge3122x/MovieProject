using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IRepository
{
    public interface IDirectorRepository
    {
        Task<IEnumerable<DirectorListDTO>> DirectorLIST();
        Task<DirectorDTO> DirectorSELECT(int directorID);
        Task<ResultDTO> DirectorSAVE(int activeUserID, int directorID, string firstName, string lastName, string? biography, DateOnly? birthDate, string? photoPath);
        Task<ResultDTO> DirectorDELETE(int activeUserID, int directorID);
    }
}
