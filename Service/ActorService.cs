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
    public class ActorService : IActorService
    {
        private readonly IActorRepository _actorRepository;
        public ActorService(IActorRepository actorRepository)
        {
            _actorRepository = actorRepository;
        }
        public async Task<IEnumerable<ActorListDTO>> ActorLIST()
        {
            return await _actorRepository.ActorLIST();
        }
        public async Task<ActorDTO> ActorSELECT(int actorID)
        {
            return await _actorRepository.ActorSELECT(actorID);
        }
        public async Task<ResultDTO> ActorSAVE(int activeUserID, int actorID, string firstName, string lastName, string biography,
                                               DateOnly? birthDate, string photoPath)
        {
            return await _actorRepository.ActorSAVE(activeUserID, actorID, firstName, lastName, biography, birthDate, photoPath);
        }
        public async Task<ResultDTO> ActorDELETE(int activeUserID, int actorID)
        {
            return await _actorRepository.ActorDELETE(activeUserID, actorID);
        }

    }
}
