using Core.DTOs;
using Core.IRepository;
using Core.IService;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.AccessControl;
using System.Text;
using System.Threading.Tasks;

namespace Service
{
    public class DirectorService: IDirectorService
    {
        private readonly IDirectorRepository _directorRepository;
        public DirectorService(IDirectorRepository directorRepository)
        {
            _directorRepository = directorRepository;
        }
        public async Task<IEnumerable<DirectorListDTO>> DirectorLIST()
        {
            return await _directorRepository.DirectorLIST();
        }
        public async Task<DirectorDTO> DirectorSELECT(int directorID)
        {
            return await _directorRepository.DirectorSELECT(directorID);
        }
        public async Task<ResultDTO> DirectorSAVE(int activeUserID, int directorID, string firstName, string lastName, string? biography, DateOnly? birthDate, string? photoPath)
        {
            return await _directorRepository.DirectorSAVE(activeUserID, directorID, firstName, lastName, biography, birthDate, photoPath);
        }
        public async Task<ResultDTO> DirectorDELETE(int activeUserID, int directorID)
        {
            return await _directorRepository.DirectorDELETE(activeUserID, directorID);
        }

    }
}
