using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IRepository
{
    public interface IActorRepository
    {
        Task<IEnumerable<ActorListDTO>> ActorLIST();
        Task<ActorDTO> ActorSELECT(int actorID);
        Task<ResultDTO> ActorSAVE(int activeUserID, int actorID, string firstName, string lastName, string biography, DateOnly? birthDate, string photoPath);
        Task<ResultDTO> ActorDELETE(int activeUserID, int actorID);

    }
}
